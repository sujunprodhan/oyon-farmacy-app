import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import Navbar from '@/sections/Navbar';
import Footer from '@/sections/Footer';
import AuthProvider from '@/provider/AuthProvider';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata = {
  title: 'Oyon Pharmacy POS',
  description: 'Medicine Shop & POS Management System',
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-theme="winter"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col pharmacy-body-bg text-base-content">
        <AuthProvider>
          <Suspense fallback={<div className="h-16 bg-white/95 border-b border-[#E5E7FB]" />}>
            <Navbar />
          </Suspense>
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
