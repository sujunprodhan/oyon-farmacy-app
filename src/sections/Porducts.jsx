import { connection } from 'next/server';
import { getProduct } from '@/actions/server/product';
import MedicinesCatalog from '@/components/MedicinesCatalog';

const Products = async () => {
  await connection();
  const products = await getProduct();

  return <MedicinesCatalog shopMedicines={products || []} />;
};

export default Products;
