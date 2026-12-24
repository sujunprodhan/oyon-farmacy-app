'use client';

import { SessionProvider } from 'next-auth/react';
import { ToastProvider } from '@/components/ui/ToastProvider';

const AuthProvider = ({ children }) => {
  return (
    <SessionProvider refetchOnWindowFocus={false} refetchWhenOffline={false}>
      <ToastProvider>{children}</ToastProvider>
    </SessionProvider>
  );
};

export default AuthProvider;
