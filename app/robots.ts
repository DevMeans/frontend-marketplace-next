import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/marketplace/account',
          '/marketplace/auth',
          '/marketplace/cart',
          '/marketplace/checkout',
          '/marketplace/order-confirmation',
          '/marketplace/order-confirmation/*',
          '/marketplace/track-order',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
