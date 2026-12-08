'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { FaCheckCircle, FaEnvelope, FaEye, FaEyeSlash, FaLock } from 'react-icons/fa';
import { useToast } from '@/components/ui/ToastProvider';

const LoginForm = () => {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 bg-white rounded-2xl shadow-lg border border-[#E5E7FB] overflow-hidden">
        {/* Left Hostinger-style Brand Panel */}
        <div className="md:col-span-2 hostinger-gradient text-white p-8 flex flex-col justify-between">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
              Oyon Pharmacy POS
            </span>
            <h2 className="text-2xl font-bold mt-4 leading-snug">
              Welcome back to your pharmacy counter
            </h2>
            <p className="text-sm text-white/80 mt-2">
              Sign in to manage medicine stock, track sales, and print customer invoices.
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-white/90 mt-8">
            <li className="flex items-center gap-2">
              <FaCheckCircle className="text-[#8C85FF] shrink-0" />
              <span>Real-time medicine stock tracking</span>
            </li>
            <li className="flex items-center gap-2">
              <FaCheckCircle className="text-[#8C85FF] shrink-0" />
              <span>Fast POS billing &amp; receipts</span>
            </li>
            <li className="flex items-center gap-2">
              <FaCheckCircle className="text-[#8C85FF] shrink-0" />
              <span>Personal shop dashboard</span>
            </li>
          </ul>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-3 p-8 md:p-10">
          <h1 className="text-2xl font-bold text-[#2F1C6A]">Sign In</h1>
          <p className="text-sm text-[#6B7280] mt-1">
            Enter your credentials to access your dashboard
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 mt-6">
            <div>
              <label className="block text-sm font-semibold text-[#2F1C6A] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <FaEnvelope
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pharmacist@example.com"
                  className="input input-bordered w-full bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none pl-10 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#2F1C6A] mb-1.5">
                Password
              </label>
              <div className="relative">
                <FaLock
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input input-bordered w-full bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none pl-10 pr-10 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#673DE6]"
                >
                  {showPassword ? <FaEyeSlash size={17} /> : <FaEye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn w-full bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl h-11 font-semibold shadow-sm"
            >
              {loading ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>

          <p className="text-sm text-center text-[#6B7280] mt-6">
            Don&apos;t have a shop account?{' '}
            <Link href="/register" className="text-[#673DE6] hover:text-[#5025D1] font-semibold">
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;
