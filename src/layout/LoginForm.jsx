'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import {
  FaArrowRight,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaHeadset,
  FaLock,
} from 'react-icons/fa';
import { useToast } from '@/components/ui/ToastProvider';

const LoginForm = () => {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const res = await signIn('credentials', {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (res?.error) {
      setError('Invalid email or password.');
      toast.error('Login failed', 'Invalid email or password.');
      return;
    }

    toast.success('Login successful', 'Welcome back to OyonPharmacy!');
    router.push('/dashboard');
    router.refresh();
  };

  return (
    <div
      style={{
        backgroundImage:
          "linear-gradient(135deg, rgba(14, 12, 29, 0.78) 0%, rgba(47, 28, 106, 0.65) 100%), url('/images/home-bg.jpg')",
      }}
      className="min-h-[calc(100vh-64px)] bg-cover bg-center flex flex-col items-center justify-center px-4 py-10"
    >
      {/* Floating Dark Glass Card */}
      <div className="w-full max-w-md bg-[#17142B]/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/15 overflow-hidden animate-card animate-glow">
        {/* Top Violet Gradient Header */}
        <div className="hostinger-gradient px-6 pt-7 pb-10 text-center text-white">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
            Pharmacy Management &amp; POS
          </p>
          <h2 className="text-xl font-bold mt-1">Oyon Pharmacy</h2>
        </div>

        {/* Floating Square Logo Badge */}
        <div className="flex justify-center -mt-7">
          <div className="w-14 h-14 rounded-2xl bg-[#17142B] shadow-lg border border-white/15 flex items-center justify-center">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#673DE6] to-[#2F1C6A] text-white flex items-center justify-center">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 8V16M8 12H16"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </div>
        </div>

        {/* Form Body */}
        <div className="px-7 pt-4 pb-7 text-white">
          <div className="text-center mb-5">
            <h1 className="text-xl font-bold text-white">Sign In to Your Shop</h1>
            <p className="text-xs text-white/60 mt-0.5">
              Enter your email &amp; password to open POS and Dashboard
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs px-3.5 py-2.5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <FaEnvelope
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pharmacist@example.com"
                  className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-10 rounded-xl h-11 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1.5">
                Password
              </label>
              <div className="relative">
                <FaLock
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-10 pr-10 rounded-xl h-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/50 hover:text-[#8C85FF]"
                >
                  {showPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-white/65 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="checkbox checkbox-xs checkbox-primary"
                />
                Remember me
              </label>
              <Link href="/register" className="text-[#A5B4FC] hover:underline font-semibold">
                Create account
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn w-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl h-11 font-semibold shadow-md"
            >
              {loading ? (
                'Signing in...'
              ) : (
                <span className="inline-flex items-center gap-2">
                  Login <FaArrowRight size={13} />
                </span>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/60">
            <span>Powered by Oyon Pharmacy</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 font-medium">
              <FaHeadset size={11} />
              Support Ready
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
