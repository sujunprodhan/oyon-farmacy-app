'use client';

import { SessionProvider } from 'next-auth/react';
import { ToastProvider } from '@/components/ui/ToastProvider';

const AuthProvider = ({ children }) => {
  return (
    <SessionProvider>
      <ToastProvider>{children}</ToastProvider>
    </SessionProvider>
  );
};

export default AuthProvider;
