import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { getCatalogMeta, searchProducts } from '@/actions/server/product';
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

  const [res, meta] = await Promise.all([
    searchProducts({ limit: 40 }),
    getCatalogMeta(),
  ]);
  return (
    <ShortListClient
      initialMedicines={res?.items || []}
      initialTotal={res?.total || 0}
      catalogMeta={meta}
    />
  );
}

export default function ShortListPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <ShortListContent />
    </Suspense>
  );
}
