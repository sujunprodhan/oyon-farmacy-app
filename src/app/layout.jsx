import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import Navbar from '@/sections/Navbar';
import Footer from '@/sections/Footer';
import SupportWidget from '@/components/SupportWidget';
import AuthProvider from '@/provider/AuthProvider';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXTAUTH_URL ||
  'https://oyonpharmacy.com';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Oyon Pharmacy | Medicine Shop, Home Delivery & POS',
    template: '%s | Oyon Pharmacy',
  },
  description:
    'Oyon Pharmacy — Trusted medicine directory, online home delivery in Bangladesh (bKash, Nagad, Upay, Card), live pharmacist chat, and pharmacy POS management.',
  keywords: [
    'Oyon Pharmacy',
    'Online Medicine Bangladesh',
    'Medicine Home Delivery',
    'Pharmacy POS',
    'Medicine Price Bangladesh',
    'bKash Nagad Upay Medicine',
    'ওষুধ হোম ডেলিভারি',
    'অয়ন ফার্মেসি',
  ],
  authors: [{ name: 'Oyon Pharmacy' }],
  creator: 'Oyon Pharmacy',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'Oyon Pharmacy',
    title: 'Oyon Pharmacy | Medicine Shop, Home Delivery & POS',
    description:
      'Browse 21,000+ medicines with Bangla details, order home delivery via bKash, Nagad, Upay, or Card, and connect via Live Chat or WhatsApp.',
    images: [
      {
        url: '/images/pharmacy-bg.jpg',
        width: 1200,
        height: 630,
        alt: 'Oyon Pharmacy Medicine Shop',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Oyon Pharmacy | Medicine Shop & Home Delivery',
    description:
      'Browse 21,000+ medicines with Bangla details and order home delivery securely.',
    images: ['/images/pharmacy-bg.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
};

const pharmacyJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Pharmacy',
  name: 'Oyon Pharmacy',
  url: SITE_URL,
  telephone: '+8801711191200',
  priceRange: '৳',
  description:
    'Trusted pharmacy offering medicine directory, home delivery via bKash, Nagad, Upay, and Card, and live pharmacist support.',
  address: {
    '@type': 'PostalAddress',
    addressCountry: 'BD',
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col pharmacy-body-bg text-base-content"
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(pharmacyJsonLd) }}
        />
        <AuthProvider>
          <Suspense fallback={<div className="h-16 bg-[#131129]/95 border-b border-white/10" />}>
            <Navbar />
          </Suspense>
          <main className="flex-1">{children}</main>
          <Footer />
          <SupportWidget />
        </AuthProvider>
      </body>
    </html>
  );
}
