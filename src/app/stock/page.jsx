import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { getStaffList } from '@/actions/server/auth';
import { getShopEmployees } from '@/actions/server/employee';
import { getProduct } from '@/actions/server/product';
import StockMedicinesClient from '@/components/StockMedicinesClient';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

export const metadata = {
  title: 'Stock Medicines',
  robots: { index: false, follow: false },
};

async function StockContent() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }
  if (session.user.role !== 'admin') {
    redirect('/dashboard');
  }

  const [products, shopEmployees, userStaff] = await Promise.all([
    getProduct({ limit: 120, onlyShop: true }),
    getShopEmployees(),
    getStaffList(),
  ]);

  const combinedStaff = [...(shopEmployees || []), ...(userStaff || [])];

  return (
    <StockMedicinesClient
      initialMedicines={products || []}
      staffList={combinedStaff}
      currentUser={session.user}
      shopName={session.user.shopName || 'Oyon Pharmacy'}
    />
  );
}

export default function StockPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <StockContent />
    </Suspense>
  );
}
