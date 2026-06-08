import type { Metadata } from 'next';
import './globals.css';
import { absoluteUrl, getSiteUrl } from '@/lib/seo';
import { MarketplaceProviders } from '@/components/marketplace-providers';
import { TopNav } from '@/components/top-nav';

const siteUrl = getSiteUrl();
const defaultSocialImage = absoluteUrl('/opengraph-image');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Marketplace mayorista | Catalogo de productos',
  description: 'Marketplace mayorista con productos por variantes, precios por volumen y rutas SEO amigables.',
  alternates: {
    canonical: '/marketplace',
  },
  openGraph: {
    type: 'website',
    siteName: 'Marketplace mayorista',
    title: 'Marketplace mayorista | Catalogo de productos',
    description: 'Marketplace mayorista con productos por variantes y precios por volumen.',
    url: '/marketplace',
    images: [
      {
        url: defaultSocialImage,
        alt: 'Marketplace mayorista',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Marketplace mayorista | Catalogo de productos',
    description: 'Marketplace mayorista con productos por variantes y precios por volumen.',
    images: [defaultSocialImage],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>
        <MarketplaceProviders>
          <div className="mk-shell">
            <TopNav />
            <main className="mk-main">{children}</main>
          </div>
        </MarketplaceProviders>
      </body>
    </html>
  );
}
