'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import {
  FaCheckCircle,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaUser,
} from 'react-icons/fa';
import { registerUser } from '@/actions/server/auth';
import { useToast } from '@/components/ui/ToastProvider';

const RegisterForm = () => {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await registerUser(form);

    if (!result.ok) {
      setLoading(false);
      setError(result.message);
      toast.error('Registration failed', result.message);
      return;
    }

    const loginRes = await signIn('credentials', {
      email: form.email,
      password: form.password,
      redirect: false,
    });

    setLoading(false);

    if (loginRes?.error) {
      toast.info('Account created', 'Please sign in with your new credentials.');
      router.push('/login');
      return;
    }

    toast.success('Welcome to OyonPharmacy!', 'Your account is ready.');
    router.push('/dashboard');
    router.refresh();
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 bg-[#17142B]/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/15 overflow-hidden animate-card">
        {/* Left Hostinger-style Brand Panel */}
        <div className="md:col-span-2 hostinger-gradient text-white p-8 flex flex-col justify-between">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
              Start Your Pharmacy POS
            </span>
            <h2 className="text-2xl font-bold mt-4 leading-snug">
              Set up your account in under a minute
            </h2>
            <p className="text-sm text-white/80 mt-2">
              Register to access OyonPharmacy POS billing and your personal dashboard.
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-white/90 mt-8">
            <li className="flex items-center gap-2">
              <FaCheckCircle className="text-[#C4B5FD] shrink-0" />
              <span>Instant dashboard access</span>
            </li>
            <li className="flex items-center gap-2">
              <FaCheckCircle className="text-[#C4B5FD] shrink-0" />
              <span>Medicine stock lookup</span>
            </li>
            <li className="flex items-center gap-2">
              <FaCheckCircle className="text-[#C4B5FD] shrink-0" />
              <span>Printable customer invoices</span>
            </li>
          </ul>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-3 p-8 md:p-10 text-white">
          <h1 className="text-2xl font-bold text-white">Create Account</h1>
          <p className="text-sm text-white/60 mt-1">
            Fill in your details to get started
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm px-4 py-2.5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 mt-6">
            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <FaUser
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
                />
                <input
                  type="text"
                  name="name"
                  required
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Sujon"
                  className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-10 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <FaEnvelope
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
                />
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="pharmacist@example.com"
                  className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-10 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">
                Password
              </label>
              <div className="relative">
                <FaLock
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Minimum 6 characters"
                  className="input input-bordered w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none pl-10 pr-10 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/50 hover:text-[#8C85FF]"
                >
                  {showPassword ? <FaEyeSlash size={17} /> : <FaEye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn w-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border-none rounded-xl h-11 font-semibold shadow-md mt-2"
            >
              {loading ? 'Creating account...' : 'Register & Open Dashboard'}
            </button>
          </form>

          <p className="text-sm text-center text-white/60 mt-5">
            Already have an account?{' '}
            <Link href="/login" className="text-[#A5B4FC] hover:text-white font-semibold">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterForm;
