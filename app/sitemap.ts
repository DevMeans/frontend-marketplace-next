import type { MetadataRoute } from 'next';
import { getProducts } from '@/lib/marketplace-api';
import { buildMarketplaceProductPath, getSiteUrl } from '@/lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const baseRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
    },
    {
      url: `${siteUrl}/marketplace`,
      lastModified: now,
    },
  ];

  try {
    const catalog = await getProducts({ skip: 1, take: 120 });
    const productRoutes = catalog.data.map((product) => ({
      url: `${siteUrl}${buildMarketplaceProductPath(product)}`,
      lastModified: now,
    }));

    return [...baseRoutes, ...productRoutes];
  } catch {
    return baseRoutes;
  }
}
