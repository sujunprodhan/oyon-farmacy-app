import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { getStaffList } from '@/actions/server/auth';
import { getShopEmployees } from '@/actions/server/employee';
import { getCustomerLedgers } from '@/actions/server/ledger';
import { getProduct } from '@/actions/server/product';
import PosTerminal from '@/components/PosTerminal';
import { PosSkeleton } from '@/components/ui/Skeleton';

export const metadata = {
  title: 'POS Billing Terminal',
  robots: { index: false, follow: false },
};

async function PosContent() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect('/login');
  }
  if (session.user.role !== 'admin') {
    redirect('/dashboard');
  }

  const [medicines, shopEmployees, userStaff, ledgerCustomers] = await Promise.all([
    getProduct(),
    getShopEmployees(),
    getStaffList(),
    getCustomerLedgers(),
  ]);

  const combinedStaff = [
    ...(shopEmployees || []),
    ...(userStaff || []),
  ];

  return (
    <PosTerminal
      initialMedicines={medicines || []}
      staffList={combinedStaff}
      ledgerCustomers={ledgerCustomers || []}
      currentUser={session.user}
      shopName={session.user.shopName || 'Oyon Pharmacy'}
    />
  );
}

export default function PosPage() {
  return (
    <Suspense fallback={<PosSkeleton />}>
      <PosContent />
    </Suspense>
  );
}
