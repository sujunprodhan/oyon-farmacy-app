import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { getAllUsers } from '@/actions/server/auth';
import { getAllChatThreads } from '@/actions/server/chat';
import { getShopEmployees } from '@/actions/server/employee';
import { getHomeDeliveryOrders } from '@/actions/server/order';
import { getCustomerLedgers } from '@/actions/server/ledger';
import { getAllPrescriptions } from '@/actions/server/prescription';
import { getDashboardProductStats } from '@/actions/server/product';
import { getAllSales, getMySales } from '@/actions/server/sale';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import UserDashboardClient from '@/components/UserDashboardClient';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

export const metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

async function DashboardContent({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }

  const resolvedParams = await searchParams;
  const forceUserView = resolvedParams?.view === 'user';

  if (session.user.role === 'admin' && !forceUserView) {
    const [productStats, sales, users, employees, orders, chatThreads, ledgers, prescriptions] =
      await Promise.all([
        getDashboardProductStats(),
        getAllSales(),
        getAllUsers(),
        getShopEmployees(),
        getHomeDeliveryOrders(),
        getAllChatThreads(),
        getCustomerLedgers(),
        getAllPrescriptions(),
      ]);

    return (
      <AdminDashboardClient
        user={session.user}
        initialMedicines={productStats?.initialMedicines || []}
        initialTotalMedicines={productStats?.totalMedicines}
        initialLowStockCount={productStats?.lowStockCount}
        initialExpiringCount={productStats?.expiringCount}
        initialSales={sales || []}
        initialUsers={users || []}
        initialEmployees={employees || []}
        initialOrders={orders || []}
        initialChats={chatThreads || []}
        initialLedgers={ledgers || []}
        initialPrescriptions={prescriptions || []}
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
