'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  FaBell,
  FaCashRegister,
  FaChevronDown,
  FaSignOutAlt,
  FaTachometerAlt,
  FaUserShield,
} from 'react-icons/fa';
import { getAllChatThreads } from '@/actions/server/chat';
import { getPendingPrescriptions } from '@/actions/server/prescription';
import BrandLogo from '@/components/BrandLogo';
import AvatarCircle from '@/components/ui/AvatarCircle';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';
import { playNotificationSound } from '@/lib/posSound';

const Navbar = () => {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const isAdmin = session?.user?.role === 'admin';
  const [unreadThreads, setUnreadThreads] = useState([]);
  const [pendingPrescriptions, setPendingPrescriptions] = useState([]);
  const prevUnreadCountRef = useRef(0);
  const prevRxCountRef = useRef(0);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;

    const loadUnread = async () => {
      const [threads, rxList] = await Promise.all([
        getAllChatThreads(),
        getPendingPrescriptions(),
      ]);
      if (!active) return;

      if (Array.isArray(threads)) {
        const pending = threads.filter((t) => {
          const last = t.messages?.[t.messages.length - 1];
          return last && last.senderRole === 'customer';
        });
        if (pending.length > prevUnreadCountRef.current && pending.length > 0) {
          playNotificationSound();
        }
        prevUnreadCountRef.current = pending.length;
        setUnreadThreads(pending);
      }

      if (Array.isArray(rxList)) {
        if (rxList.length > prevRxCountRef.current && rxList.length > 0) {
          playNotificationSound();
        }
        prevRxCountRef.current = rxList.length;
        setPendingPrescriptions(rxList);
      }
    };

    loadUnread();
    const timer = setInterval(loadUnread, 15000);
    const onReplied = () => loadUnread();
    window.addEventListener('oyon-chat-replied', onReplied);
    window.addEventListener('oyon-prescription-updated', onReplied);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('oyon-chat-replied', onReplied);
      window.removeEventListener('oyon-prescription-updated', onReplied);
    };
  }, [isAdmin]);

  const totalAlerts = unreadThreads.length + pendingPrescriptions.length;

  const handleLogout = async () => {
    await signOut({ redirect: false });
    toast.info('Logged out', 'You have been signed out safely.');
    router.push('/login');
    router.refresh();
  };

  const navItems = [
    { name: 'Home', href: '/' },
    { name: 'Medicines', href: '/product' },
    { name: 'Upload Prescription', href: '/prescription' },
    ...(session?.user?.role === 'admin'
      ? [
          { name: 'Stock Medicines', href: '/stock' },
          { name: 'Short List', href: '/short-list' },
          { name: 'POS Billing', href: '/pos' },
        ]
      : []),
    { name: 'Home Delivery', href: '/order' },
    { name: 'Dashboard', href: '/dashboard' },
  ];

  const navLinks = navItems.map((item) => {
    const isActive = pathname === item.href;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          className={`font-medium rounded-lg transition-colors ${
            isActive
              ? 'bg-[#673DE6] text-white font-semibold shadow-sm'
              : 'text-white/75 hover:text-white hover:bg-white/10'
          }`}
        >
          {item.name}
        </Link>
      </li>
    );
  });

  return (
    <header className="bg-[#131129]/95 backdrop-blur border-b border-white/10 sticky top-0 z-30">
      <div className="navbar max-w-7xl mx-auto px-4">
        <div className="navbar-start">
          <BrandLogo href="/" darkBg />
        </div>

        <div className="navbar-center hidden lg:flex">
          <ul className="menu menu-horizontal px-1 gap-1">{navLinks}</ul>
        </div>

        <div className="navbar-end gap-2">
          {isAdmin && (
            <div className="dropdown dropdown-end">
              <div
                tabIndex={0}
                role="button"
                aria-label="Notifications"
                className="btn btn-ghost btn-sm btn-circle relative text-white hover:bg-white/10"
              >
                <FaBell size={16} />
                {totalAlerts > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                    {totalAlerts}
                  </span>
                )}
              </div>

              <div
                tabIndex={0}
                className="dropdown-content bg-[#1B1734] rounded-2xl z-30 mt-3 w-72 p-3 shadow-2xl border border-white/10 text-white space-y-2"
              >
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="text-xs font-bold">Notifications</span>
                  <span className="badge badge-xs bg-[#673DE6] text-white border-none">
                    {totalAlerts} New
                  </span>
                </div>

                {totalAlerts === 0 ? (
                  <p className="text-xs text-white/55 text-center py-4">
                    কোনো নতুন নোটিফিকেশন নেই।
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-1.5">
                    {pendingPrescriptions.map((rx) => (
                      <Link
                        key={rx._id}
                        href="/dashboard#sec-prescriptions"
                        className="block rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 p-2.5 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-amber-300 truncate">
                            প্রেসক্রিপশন: {rx.orderNo}
                          </span>
                          <span className="text-[10px] text-white/60 shrink-0">
                            {rx.phone}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/85 truncate mt-0.5">
                          {rx.customerName} — {rx.address}
                        </p>
                      </Link>
                    ))}
                    {unreadThreads.map((t) => {
                      const lastMsg = t.messages?.[t.messages.length - 1];
                      return (
                        <Link
                          key={t.sessionKey}
                          href={`/dashboard?chat=${encodeURIComponent(t.sessionKey)}#sec-chats`}
                          className="block rounded-xl bg-[#0E0C1D] hover:bg-white/10 border border-white/10 p-2.5 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#C4B5FD] truncate">
                              {t.customerName}
                            </span>
                            {t.customerPhone && (
                              <span className="text-[10px] text-white/55 shrink-0">
                                {t.customerPhone}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-white/80 truncate mt-0.5">
                            {lastMsg?.message}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {status === 'loading' ? (
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-16 rounded-lg" />
            </div>
          ) : session?.user ? (
            <div className="dropdown dropdown-end">
              <div
                tabIndex={0}
                role="button"
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold p-1 sm:py-1 sm:pl-1.5 sm:pr-3 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <AvatarCircle name={session.user.name} image={session.user.image} size="xs" />
                <span className="hidden sm:inline-block max-w-[110px] md:max-w-none truncate">
                  {session.user.name}
                </span>
                <span className="hidden sm:inline-block uppercase text-[10px] px-1.5 py-0.5 rounded bg-[#673DE6] text-white shrink-0">
                  {session.user.role || 'user'}
                </span>
                <FaChevronDown size={10} className="hidden sm:inline-block text-white/60 shrink-0" />
              </div>

              <ul
                tabIndex={0}
                className="menu dropdown-content bg-[#1B1734] rounded-2xl z-30 mt-2.5 w-60 p-2 shadow-2xl border border-white/10 text-white"
              >
                <li className="px-3 py-2 border-b border-white/10 mb-1 pointer-events-none">
                  <div className="flex items-center gap-2.5 p-0">
                    <AvatarCircle name={session.user.name} image={session.user.image} size="md" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {session.user.name}
                      </p>
                      <p className="text-[11px] text-white/60 truncate">{session.user.email}</p>
                    </div>
                  </div>
                </li>

                {session.user.role === 'admin' ? (
                  <>
                    <li>
                      <Link
                        href="/dashboard"
                        className="text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white rounded-xl"
                      >
                        <FaUserShield size={14} className="text-[#8C85FF]" />
                        Admin Dashboard
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/dashboard?view=user"
                        className="text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white rounded-xl"
                      >
                        <FaTachometerAlt size={14} className="text-[#8C85FF]" />
                        User Dashboard
                      </Link>
                    </li>
                  </>
                ) : (
                  <li>
                    <Link
                      href="/dashboard"
                      className="text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white rounded-xl"
                    >
                      <FaTachometerAlt size={14} className="text-[#8C85FF]" />
                      User Dashboard
                    </Link>
                  </li>
                )}

                {isAdmin && (
                  <li>
                    <Link
                      href="/pos"
                      className="text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white rounded-xl"
                    >
                      <FaCashRegister size={14} className="text-[#8C85FF]" />
                      POS Billing
                    </Link>
                  </li>
                )}

                <li className="mt-1 pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="text-sm font-medium text-rose-400 hover:bg-rose-500/15 rounded-xl"
                  >
                    <FaSignOutAlt size={14} />
                    Logout
                  </button>
                </li>
              </ul>
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="btn btn-sm btn-ghost text-white/85 hover:bg-white/10 rounded-lg"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-lg px-4"
              >
                Register
              </Link>
            </>
          )}

          <div className="dropdown dropdown-end lg:hidden">
            <div tabIndex={0} role="button" className="btn btn-ghost btn-sm text-white px-2">
              <svg
                aria-label="Menu"
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h8m-8 6h16"
                />
              </svg>
            </div>
            <ul
              tabIndex={-1}
              className="menu menu-sm dropdown-content bg-[#1B1734] rounded-xl z-30 mt-3 w-52 p-2 shadow-2xl border border-white/10"
            >
              {navLinks}
            </ul>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
