'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { FaCashRegister, FaChevronDown, FaSignOutAlt, FaTachometerAlt, FaUserShield } from 'react-icons/fa';
import BrandLogo from '@/components/BrandLogo';
import AvatarCircle from '@/components/ui/AvatarCircle';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';

const Navbar = () => {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();

  const handleLogout = async () => {
    await signOut({ redirect: false });
    toast.info('Logged out', 'You have been signed out safely.');
    router.push('/login');
    router.refresh();
  };

  const navItems = [
    { name: 'Home', href: '/' },
    { name: 'Medicines', href: '/product' },
    { name: 'POS Billing', href: '/pos' },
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
              ? 'bg-[#F4F5FF] text-[#673DE6] font-semibold'
              : 'text-[#1D1E20] hover:text-[#673DE6] hover:bg-[#F6F7FE]'
          }`}
        >
          {item.name}
        </Link>
      </li>
    );
  });

  return (
    <header className="bg-white/95 backdrop-blur border-b border-[#E5E7FB] sticky top-0 z-30">
      <div className="navbar max-w-7xl mx-auto px-4">
        <div className="navbar-start">
          <div className="dropdown">
            <div tabIndex={0} role="button" className="btn btn-ghost lg:hidden text-[#2F1C6A]">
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
              className="menu menu-sm dropdown-content bg-white rounded-xl z-20 mt-3 w-52 p-2 shadow-lg border border-[#E5E7FB]"
            >
              {navLinks}
            </ul>
          </div>
          <BrandLogo href="/" />
        </div>

        <div className="navbar-center hidden lg:flex">
          <ul className="menu menu-horizontal px-1 gap-1">{navLinks}</ul>
        </div>

        <div className="navbar-end gap-2">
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
                className="inline-flex items-center gap-2 rounded-full bg-[#F4F5FF] hover:bg-[#E5E7FB]/70 border border-[#E5E7FB] text-[#2F1C6A] text-xs font-semibold py-1 pl-1.5 pr-3 cursor-pointer transition-colors"
              >
                <AvatarCircle name={session.user.name} image={session.user.image} size="xs" />
                <span className="max-w-[90px] sm:max-w-none truncate">{session.user.name}</span>
                <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-[#673DE6] text-white">
                  {session.user.role || 'user'}
                </span>
                <FaChevronDown size={10} className="text-[#6B7280]" />
              </div>

              <ul
                tabIndex={0}
                className="menu dropdown-content bg-white rounded-2xl z-30 mt-2.5 w-60 p-2 shadow-lg border border-[#E5E7FB]"
              >
                <li className="px-3 py-2 border-b border-[#E5E7FB] mb-1 pointer-events-none">
                  <div className="flex items-center gap-2.5 p-0">
                    <AvatarCircle name={session.user.name} image={session.user.image} size="md" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#2F1C6A] truncate">
                        {session.user.name}
                      </p>
                      <p className="text-[11px] text-[#6B7280] truncate">{session.user.email}</p>
                    </div>
                  </div>
                </li>

                {session.user.role === 'admin' ? (
                  <>
                    <li>
                      <Link
                        href="/dashboard"
                        className="text-sm font-medium text-[#2F1C6A] hover:bg-[#F4F5FF] hover:text-[#673DE6] rounded-xl"
                      >
                        <FaUserShield size={14} className="text-[#673DE6]" />
                        Admin Dashboard
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/dashboard?view=user"
                        className="text-sm font-medium text-[#2F1C6A] hover:bg-[#F4F5FF] hover:text-[#673DE6] rounded-xl"
                      >
                        <FaTachometerAlt size={14} className="text-[#673DE6]" />
                        User Dashboard
                      </Link>
                    </li>
                  </>
                ) : (
                  <li>
                    <Link
                      href="/dashboard"
                      className="text-sm font-medium text-[#2F1C6A] hover:bg-[#F4F5FF] hover:text-[#673DE6] rounded-xl"
                    >
                      <FaTachometerAlt size={14} className="text-[#673DE6]" />
                      User Dashboard
                    </Link>
                  </li>
                )}

                <li>
                  <Link
                    href="/pos"
                    className="text-sm font-medium text-[#2F1C6A] hover:bg-[#F4F5FF] hover:text-[#673DE6] rounded-xl"
                  >
                    <FaCashRegister size={14} className="text-[#673DE6]" />
                    POS Billing
                  </Link>
                </li>

                <li className="mt-1 pt-1 border-t border-[#E5E7FB]">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl"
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
                className="btn btn-sm btn-ghost text-[#2F1C6A] hover:bg-[#F4F5FF] rounded-lg"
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
        </div>
      </div>
    </header>
  );
};

export default Navbar;
