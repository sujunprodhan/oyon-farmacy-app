import { Suspense } from 'react';
import Products from '@/pages/Porducts';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

const ProductPage = () => {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Products />
    </Suspense>
  );
};

export default ProductPage;
