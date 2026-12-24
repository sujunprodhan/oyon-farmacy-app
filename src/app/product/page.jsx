import { Suspense } from 'react';
import Products from '@/sections/Porducts';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

export const metadata = {
  title: 'All Medicines Directory',
  description:
    'Browse 21,600+ medicines in Bangladesh by brand, generic name, company, dosage form, and price with Bengali details.',
  alternates: {
    canonical: '/product',
  },
};

const ProductPage = () => {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Products />
    </Suspense>
  );
};

export default ProductPage;
