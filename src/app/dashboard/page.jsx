import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { getAllUsers } from '@/actions/server/auth';
import { getShopEmployees } from '@/actions/server/employee';
import { getProduct } from '@/actions/server/product';
import { getAllSales, getMySales } from '@/actions/server/sale';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import UserDashboardClient from '@/components/UserDashboardClient';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

async function DashboardContent({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }

  const resolvedParams = await searchParams;
  const forceUserView = resolvedParams?.view === 'user';

  if (session.user.role === 'admin' && !forceUserView) {
    const [medicines, sales, users, employees] = await Promise.all([
      getProduct(),
      getAllSales(),
      getAllUsers(),
      getShopEmployees(),
    ]);

    return (
      <AdminDashboardClient
        user={session.user}
        initialMedicines={medicines || []}
        initialSales={sales || []}
        initialUsers={users || []}
        initialEmployees={employees || []}
      />
    );
  }

  const [medicines, sales] = await Promise.all([getProduct(), getMySales()]);

  return (
    <UserDashboardClient
      user={session.user}
      initialMedicines={medicines || []}
      initialSales={sales || []}
    />
  );
}

export default function DashboardPage({ searchParams }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
