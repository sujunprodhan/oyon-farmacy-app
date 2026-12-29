import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { getProduct } from '@/actions/server/product';
import ShortListClient from '@/components/ShortListClient';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

export const metadata = {
  title: 'Short Medicine List',
  robots: { index: false, follow: false },
};

async function ShortListContent() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }
  if (session.user.role !== 'admin') {
    redirect('/dashboard');
  }

  const products = await getProduct();
  return <ShortListClient initialMedicines={products || []} />;
}

export default function ShortListPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <ShortListContent />
    </Suspense>
  );
}
