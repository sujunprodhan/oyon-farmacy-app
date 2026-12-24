import { collection, dbConnect } from '@/lib/dbConnect';

export default async function sitemap() {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXTAUTH_URL ||
    'https://oyonpharmacy.com'
  ).replace(/\/+$/, '');

  const staticRoutes = [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${siteUrl}/product`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/order`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
  ];

  try {
    const products = await dbConnect(collection.PRODUCT)
      .find({}, { projection: { _id: 1, createdAt: 1 } })
      .sort({ _id: -1 })
      .limit(5000)
      .toArray();

    const productRoutes = products.map((p) => ({
      url: `${siteUrl}/product/${p._id.toString()}`,
      lastModified: p.createdAt ? new Date(p.createdAt) : new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    }));

    return [...staticRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
