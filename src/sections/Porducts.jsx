import { connection } from 'next/server';
import { getCatalogMeta, searchProducts } from '@/actions/server/product';
import MedicinesCatalog from '@/components/MedicinesCatalog';

const Products = async () => {
  await connection();
  const [res, meta] = await Promise.all([
    searchProducts({ limit: 60 }),
    getCatalogMeta(),
  ]);

  return (
    <MedicinesCatalog
      shopMedicines={res?.items || []}
      initialTotal={res?.total || 0}
      catalogMeta={meta}
    />
  );
};

export default Products;
