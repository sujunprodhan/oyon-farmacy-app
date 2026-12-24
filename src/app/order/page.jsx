import { Suspense } from 'react';
import { connection } from 'next/server';
import { getProduct } from '@/actions/server/product';
import HomeDeliveryClient from '@/components/HomeDeliveryClient';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

export const metadata = {
  title: 'Home Delivery Medicine Order',
  description:
    'Order authentic medicines online for fast home delivery from Oyon Pharmacy using bKash, Nagad, Upay, or Card.',
  alternates: {
    canonical: '/order',
  },
};

async function OrderContent({ searchParams }) {
  await connection();
  const resolvedParams = await searchParams;
  const products = await getProduct();

  return (
    <HomeDeliveryClient
      initialMedicines={products || []}
      preselectedId={resolvedParams?.med || ''}
    />
  );
}

export default function OrderPage({ searchParams }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OrderContent searchParams={searchParams} />
    </Suspense>
  );
}
