import { Suspense } from 'react';
import { connection } from 'next/server';
import { getProduct } from '@/actions/server/product';
import HomeDeliveryClient from '@/components/HomeDeliveryClient';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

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
